import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { server } from '../main';
import { toast } from 'react-toastify';

const Register = () => {

  const [formData, setFormData] = useState({ email: "", password: "", name: "" });
  const [btnLoading, setBtnLoading] = useState(false);

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setBtnLoading(true);

    try {
      const { email, password } = formData;
      const { data } = await axios.post(`${server}/api/v1/register`, {
        name, email, password
      });
      toast.success(data.message);
      setFormData({ email: "", password: "", name: "" });
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Unable to reach the server. Please try again."
      )
    } finally {
      setBtnLoading(false);
    }
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  }

  return (
    <section className="text-gray-600 body-font">
      <div className="container px-5 py-24 mx-auto flex flex-wrap items-center">
        <div className="lg:w-3/5 md:w-1/2 md:pr-16 lg:pr-0 pr-0">
          <h1 className="title-font font-medium text-3xl text-gray-900">Slow-carb next level shoindcgoitch ethical authentic, poko scenester</h1>
          <p className="leading-relaxed mt-4">Poke slow-carb mixtape knausgaard, typewriter street art gentrify hammock starladder roathse. Craies vegan tousled etsy austin.</p>
        </div>
        <form onSubmit={handleFormSubmit} className="lg:w-2/6 md:w-1/2 bg-gray-100 rounded-lg p-8 flex flex-col md:ml-auto w-full mt-10 md:mt-0">
          <h2 className="text-gray-900 text-lg font-medium title-font mb-5">Sign Up</h2>
          <div className="relative mb-4">
            <label htmlFor="email" className="leading-7 text-sm text-gray-600">Email</label>
            <input type="email" id="email" value={formData.email} onChange={(e) => handleInputChange(e)} name="email" className="w-full bg-white rounded border border-gray-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 text-base outline-none text-gray-700 py-1 px-3 leading-8 transition-colors duration-200 ease-in-out" />
          </div>

          <div className="relative mb-4">
            <label htmlFor="name" className="leading-7 text-sm text-gray-600">Name</label>
            <input type="text" id="name" value={formData.name} onChange={(e) => handleInputChange(e)} name="name" className="w-full bg-white rounded border border-gray-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 text-base outline-none text-gray-700 py-1 px-3 leading-8 transition-colors duration-200 ease-in-out" />
          </div>

          <div className="relative mb-4">
            <label htmlFor="password" className="leading-7 text-sm text-gray-600">Password</label>
            <input type="password" id="password" value={formData.password} onChange={(e) => handleInputChange(e)} name="password" className="w-full bg-white rounded border border-gray-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 text-base outline-none text-gray-700 py-1 px-3 leading-8 transition-colors duration-200 ease-in-out" />
          </div>
          <button disabled={btnLoading} className="text-white bg-indigo-500 border-0 py-2 px-8 focus:outline-none hover:bg-indigo-600 rounded text-lg">
            {btnLoading ? "Submitting..." : "Register"}
          </button>
          <Link to={"/login"} className="text-xs text-gray-500 mt-3">'Have an account?</Link>
        </form>
      </div>
    </section>
  )
}

export default Register;
